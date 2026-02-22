<?php

namespace App\Repository;

use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use Symfony\Component\Security\Core\Exception\UnsupportedUserException;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\PasswordUpgraderInterface;

/**
 * @extends ServiceEntityRepository<User>
 */
class UserRepository extends ServiceEntityRepository implements PasswordUpgraderInterface
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, User::class);
    }

    public function upgradePassword(PasswordAuthenticatedUserInterface $user, string $newHashedPassword): void
    {
        if (!$user instanceof User) {
            throw new UnsupportedUserException(sprintf('Instances of "%s" are not supported.', $user::class));
        }

        $user->setPassword($newHashedPassword);
        $this->getEntityManager()->flush();
    }

    public function createUsersQueryBuilder(string $alias = 'u')
    {
        return $this->createQueryBuilder($alias)
            ->orderBy(sprintf('%s.nom', $alias), 'ASC')
            ->addOrderBy(sprintf('%s.prenom', $alias), 'ASC');
    }

    public function createMedecinsQueryBuilder(string $alias = 'u')
    {
        return $this->createQueryBuilder($alias)
            ->andWhere(sprintf('%s.roles LIKE :role', $alias))
            ->setParameter('role', '%ROLE_MEDECIN%')
            ->orderBy(sprintf('%s.nom', $alias), 'ASC')
            ->addOrderBy(sprintf('%s.prenom', $alias), 'ASC');
    }

    public function createPatientsQueryBuilder(string $alias = 'u')
    {
        return $this->createQueryBuilder($alias)
            ->andWhere(sprintf('%s.roles LIKE :role', $alias))
            ->setParameter('role', '%ROLE_PATIENT%')
            ->orderBy(sprintf('%s.nom', $alias), 'ASC')
            ->addOrderBy(sprintf('%s.prenom', $alias), 'ASC');
    }
}
