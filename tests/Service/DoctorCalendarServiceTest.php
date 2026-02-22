<?php

declare(strict_types=1);

namespace App\Tests\Service;

use App\Dto\Calendar\AvailabilityExceptionInputDto;
use App\Dto\Calendar\RecurringAvailabilityInputDto;
use App\Dto\Calendar\TimeBlockInputDto;
use App\Entity\DoctorAvailabilityException;
use App\Entity\DoctorRecurringAvailability;
use App\Entity\DoctorTimeBlock;
use App\Entity\RendezVous;
use App\Repository\DoctorAvailabilityExceptionRepository;
use App\Repository\DoctorRecurringAvailabilityRepository;
use App\Repository\DoctorTimeBlockRepository;
use App\Repository\RendezVousRepository;
use App\Service\DoctorCalendarService;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;

class DoctorCalendarServiceTest extends TestCase
{
    public function testBuildCalendarWithRecurringAvailability(): void
    {
        $recurring = (new DoctorRecurringAvailability())
            ->setDoctorId(1)
            ->setWeekday(1)
            ->setStartTime(new \DateTimeImmutable('09:00'))
            ->setEndTime(new \DateTimeImmutable('10:00'))
            ->setSlotMinutes(30);

        $service = $this->makeService(
            recurringRows: [$recurring],
            exceptions: [],
            blocks: [],
            appointments: []
        );

        $result = $service->buildCalendar(
            doctorId: 1,
            from: new \DateTimeImmutable('2026-02-23'),
            to: new \DateTimeImmutable('2026-02-23'),
            view: 'day'
        )->toArray();

        self::assertSame(2, $result['days'][0]['summary']['available']);
        self::assertSame(0, $result['days'][0]['summary']['busy']);
        self::assertSame('AVAILABLE', $result['days'][0]['slots'][0]['state']);
    }

    public function testBuildCalendarWithFullDayException(): void
    {
        $recurring = (new DoctorRecurringAvailability())
            ->setDoctorId(1)
            ->setWeekday(1)
            ->setStartTime(new \DateTimeImmutable('09:00'))
            ->setEndTime(new \DateTimeImmutable('10:00'))
            ->setSlotMinutes(30);

        $exception = (new DoctorAvailabilityException())
            ->setDoctorId(1)
            ->setDate(new \DateTimeImmutable('2026-02-23'))
            ->setType(DoctorAvailabilityException::TYPE_FULL_DAY);

        $service = $this->makeService(
            recurringRows: [$recurring],
            exceptions: [$exception],
            blocks: [],
            appointments: []
        );

        $result = $service->buildCalendar(
            doctorId: 1,
            from: new \DateTimeImmutable('2026-02-23'),
            to: new \DateTimeImmutable('2026-02-23'),
            view: 'day'
        )->toArray();

        self::assertSame(0, $result['days'][0]['summary']['available']);
        self::assertSame(2, $result['days'][0]['summary']['unavailable']);
        self::assertSame('UNAVAILABLE', $result['days'][0]['slots'][0]['state']);
    }

    public function testBuildCalendarWithBlockAndAppointments(): void
    {
        $recurring = (new DoctorRecurringAvailability())
            ->setDoctorId(1)
            ->setWeekday(1)
            ->setStartTime(new \DateTimeImmutable('09:00'))
            ->setEndTime(new \DateTimeImmutable('11:00'))
            ->setSlotMinutes(30);

        $block = (new DoctorTimeBlock())
            ->setDoctorId(1)
            ->setStartDatetime(new \DateTimeImmutable('2026-02-23 10:00:00'))
            ->setEndDatetime(new \DateTimeImmutable('2026-02-23 10:30:00'));

        $appointments = [
            ['id' => 1, 'date' => '2026-02-23', 'time' => '09:00', 'status' => RendezVous::STATUT_ACCEPTE],
            ['id' => 2, 'date' => '2026-02-23', 'time' => '10:30', 'status' => RendezVous::STATUT_EN_COURS],
        ];

        $service = $this->makeService(
            recurringRows: [$recurring],
            exceptions: [],
            blocks: [$block],
            appointments: $appointments
        );

        $result = $service->buildCalendar(
            doctorId: 1,
            from: new \DateTimeImmutable('2026-02-23'),
            to: new \DateTimeImmutable('2026-02-23'),
            view: 'day'
        )->toArray();

        self::assertSame(1, $result['days'][0]['summary']['busy']);
        self::assertSame(1, $result['days'][0]['summary']['pending']);
        self::assertSame(1, $result['days'][0]['summary']['unavailable']);
    }

    public function testCreateInputValidation(): void
    {
        $service = $this->makeService([], [], [], []);

        $this->expectException(\InvalidArgumentException::class);
        $service->upsertRecurring(new RecurringAvailabilityInputDto(
            id: null,
            doctorId: 1,
            weekday: 1,
            startTime: '15:00',
            endTime: '09:00',
            slotMinutes: 30
        ));
    }

    public function testExceptionValidation(): void
    {
        $service = $this->makeService([], [], [], []);

        $this->expectException(\InvalidArgumentException::class);
        $service->createException(new AvailabilityExceptionInputDto(
            doctorId: 1,
            date: '2026-02-23',
            type: DoctorAvailabilityException::TYPE_PARTIAL,
            startTime: '12:00',
            endTime: '10:00'
        ));
    }

    public function testBlockValidation(): void
    {
        $service = $this->makeService([], [], [], []);

        $this->expectException(\InvalidArgumentException::class);
        $service->createBlock(new TimeBlockInputDto(
            doctorId: 1,
            startDatetime: '2026-02-23T15:00:00+01:00',
            endDatetime: '2026-02-23T14:00:00+01:00',
            note: null
        ));
    }

    /**
     * @param DoctorRecurringAvailability[] $recurringRows
     * @param DoctorAvailabilityException[] $exceptions
     * @param DoctorTimeBlock[] $blocks
     * @param array<int, array{id:int,date:string,time:string,status:string}> $appointments
     */
    private function makeService(
        array $recurringRows,
        array $exceptions,
        array $blocks,
        array $appointments
    ): DoctorCalendarService {
        $recurringRepository = $this->createMock(DoctorRecurringAvailabilityRepository::class);
        $exceptionRepository = $this->createMock(DoctorAvailabilityExceptionRepository::class);
        $blockRepository = $this->createMock(DoctorTimeBlockRepository::class);
        $rendezVousRepository = $this->createMock(RendezVousRepository::class);
        $entityManager = $this->createMock(EntityManagerInterface::class);

        $recurringRepository->method('findForDoctor')->willReturn($recurringRows);
        $exceptionRepository->method('findForDoctorBetween')->willReturn($exceptions);
        $blockRepository->method('findForDoctorBetween')->willReturn($blocks);
        $rendezVousRepository->method('findCalendarAppointmentsBetween')->willReturn($appointments);

        return new DoctorCalendarService(
            $recurringRepository,
            $exceptionRepository,
            $blockRepository,
            $rendezVousRepository,
            $entityManager
        );
    }
}
