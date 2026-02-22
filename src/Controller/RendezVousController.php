<?php

namespace App\Controller;

use App\Entity\RendezVous;
use App\Entity\User;
use App\Form\RendezVousDemandeType;
use App\Repository\RendezVousRepository;
use App\Service\RendezVousConflictManager;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\Form\FormError;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/rdv', name: 'rendez_vous_')]
class RendezVousController extends AbstractController
{
    #[Route('', name: 'index', methods: ['GET'])]
    public function index(): Response
    {
        return $this->redirectToRoute('rendez_vous_new');
    }

    #[Route('/mes-demandes', name: 'suivi', methods: ['GET'])]
    public function suivi(Request $request, RendezVousRepository $repository): Response
    {
        $search = trim((string) $request->query->get('q', ''));
        $sort = (string) $request->query->get('sort', 'date');
        $dir = mb_strtolower((string) $request->query->get('dir', 'asc'));
        $dir = 'desc' === $dir ? 'desc' : 'asc';

        $currentUser = $this->getUser();
        if (!$currentUser instanceof User || !in_array('ROLE_PATIENT', $currentUser->getRoles(), true)) {
            return $this->render('frontend/rendez_vous/suivi.html.twig', [
                'rendezVousList' => [],
                'accessError' => 'Connexion patient requise pour voir le suivi de vos demandes.',
                'currentSearch' => $search,
                'currentSort' => $sort,
                'currentDir' => $dir,
            ], new Response(status: Response::HTTP_FORBIDDEN));
        }

        return $this->render('frontend/rendez_vous/suivi.html.twig', [
            'rendezVousList' => $repository->searchForPatientList($currentUser, $search, $sort, $dir),
            'accessError' => null,
            'currentSearch' => $search,
            'currentSort' => $sort,
            'currentDir' => $dir,
        ]);
    }

    #[Route('/new', name: 'new', methods: ['GET', 'POST'])]
    public function new(
        Request $request,
        EntityManagerInterface $entityManager,
        RendezVousConflictManager $conflictManager
    ): Response
    {
        $rdv = new RendezVous();
        $rdv->setStatut(RendezVous::STATUT_EN_COURS);
        $responseStatus = Response::HTTP_OK;

        $form = $this->createForm(RendezVousDemandeType::class, $rdv);
        $form->handleRequest($request);

        if ($form->isSubmitted() && !$form->isValid()) {
            $responseStatus = Response::HTTP_UNPROCESSABLE_ENTITY;

            if ($this->expectsJson($request)) {
                return $this->jsonValidationError(
                    'Le formulaire contient des erreurs.',
                    $this->extractFormErrors($form),
                    Response::HTTP_UNPROCESSABLE_ENTITY
                );
            }
        }

        if ($form->isSubmitted() && $form->isValid()) {
            $rdv->setStatut(RendezVous::STATUT_EN_COURS);

            $currentUser = $this->getUser();
            if (!$currentUser instanceof User || !in_array('ROLE_PATIENT', $currentUser->getRoles(), true)) {
                $form->addError(new FormError('Vous devez etre connecte en tant que patient pour reserver.'));
                $this->addFlash('error', 'Connexion patient requise.');
                $responseStatus = Response::HTTP_FORBIDDEN;

                if ($this->expectsJson($request)) {
                    return $this->jsonValidationError(
                        'Compte patient requis',
                        ['patient' => 'Vous devez etre connecte en tant que patient pour reserver.'],
                        Response::HTTP_FORBIDDEN
                    );
                }
            } else {
                $rdv->setPatient($currentUser);
            }

            $analysis = $conflictManager->analyze($rdv);

            if ($analysis['isPast']) {
                $form->get('heureRdv')->addError(new FormError('La date et l\'heure du rendez-vous ne peuvent pas etre dans le passe.'));
                $this->addFlash('error', 'Le formulaire contient des erreurs.');
                $responseStatus = Response::HTTP_UNPROCESSABLE_ENTITY;

                if ($this->expectsJson($request)) {
                    return $this->jsonValidationError(
                        'Date/heure invalide',
                        ['heure' => 'La date et l\'heure du rendez-vous ne peuvent pas etre dans le passe.'],
                        Response::HTTP_UNPROCESSABLE_ENTITY
                    );
                }
            } elseif ($analysis['hasConflict']) {
                $form->get('heureRdv')->addError(new FormError('Creneau deja reserve'));
                $this->addFlash('error', 'Creneau indisponible.');
                $responseStatus = Response::HTTP_CONFLICT;

                if ($this->expectsJson($request)) {
                    return $this->jsonConflictResponse($analysis['suggestions']);
                }
            }

            if ($form->isValid()) {
                try {
                    $entityManager->getConnection()->transactional(function () use ($entityManager, $rdv): void {
                        $entityManager->persist($rdv);
                        $entityManager->flush();
                    });

                    if ($this->expectsJson($request)) {
                        return $this->json([
                            'success' => true,
                            'message' => 'Rendez-vous cree avec succes.',
                            'data' => [
                                'id' => $rdv->getId(),
                                'doctorId' => $rdv->getMedecin()?->getId(),
                                'date' => $rdv->getDateRdv()?->format('Y-m-d'),
                                'time' => $rdv->getHeureRdv()?->format('H:i'),
                                'status' => $rdv->getStatut(),
                            ],
                        ], Response::HTTP_CREATED);
                    }

                    $this->addFlash('success', 'Votre demande de rendez-vous a ete enregistree.');

                    return $this->redirectToRoute('rendez_vous_new');
                } catch (UniqueConstraintViolationException) {
                    $suggestions = [];
                    $medecin = $rdv->getMedecin();
                    if (null !== $medecin && null !== $medecin->getId() && null !== $rdv->getDateRdv() && null !== $rdv->getHeureRdv()) {
                        $suggestions = $conflictManager->analyze($rdv)['suggestions'];
                    }

                    $form->get('heureRdv')->addError(new FormError('Creneau deja reserve'));
                    $this->addFlash('error', 'Creneau indisponible.');
                    $responseStatus = Response::HTTP_CONFLICT;

                    if ($this->expectsJson($request)) {
                        return $this->jsonConflictResponse($suggestions);
                    }
                }
            }
        }

        return $this->render('frontend/rendez_vous/new.html.twig', [
            'form' => $form->createView(),
        ], new Response(status: $responseStatus));
    }

    private function expectsJson(Request $request): bool
    {
        return $request->isXmlHttpRequest() || 'json' === $request->getRequestFormat() || str_contains((string) $request->headers->get('Accept'), 'application/json');
    }

    /**
     * @param string[] $suggestions
     */
    private function jsonConflictResponse(array $suggestions): JsonResponse
    {
        return $this->json([
            'success' => false,
            'message' => 'Creneau indisponible',
            'errors' => [
                'heure' => 'Creneau deja reserve',
            ],
            'meta' => [
                'suggestions' => $suggestions,
            ],
        ], Response::HTTP_CONFLICT);
    }

    /**
     * @param array<string, string> $errors
     */
    private function jsonValidationError(string $message, array $errors, int $statusCode): JsonResponse
    {
        return $this->json([
            'success' => false,
            'message' => $message,
            'errors' => $errors,
        ], $statusCode);
    }

    /**
     * @return array<string, string>
     */
    private function extractFormErrors(FormInterface $form): array
    {
        $errors = [];

        foreach ($form->all() as $child) {
            if (!$child->isSubmitted() || $child->isValid()) {
                continue;
            }

            foreach ($child->getErrors(true) as $error) {
                $errors[$child->getName()] = $error->getMessage();
                break;
            }
        }

        if ([] === $errors) {
            foreach ($form->getErrors(true) as $error) {
                $origin = $error->getOrigin();
                if ($origin) {
                    $errors[$origin->getName()] = $error->getMessage();
                }
            }
        }

        return $errors;
    }
}
