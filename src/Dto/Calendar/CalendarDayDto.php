<?php

declare(strict_types=1);

namespace App\Dto\Calendar;

final class CalendarDayDto
{
    /**
     * @param CalendarSlotDto[] $slots
     */
    public function __construct(
        public readonly string $date,
        public readonly bool $isAvailable,
        public readonly array $slots,
        public readonly int $availableCount,
        public readonly int $busyCount,
        public readonly int $unavailableCount,
        public readonly int $pendingCount
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'date' => $this->date,
            'isAvailable' => $this->isAvailable,
            'summary' => [
                'available' => $this->availableCount,
                'busy' => $this->busyCount,
                'unavailable' => $this->unavailableCount,
                'pending' => $this->pendingCount,
            ],
            'slots' => array_map(
                static fn (CalendarSlotDto $slot): array => $slot->toArray(),
                $this->slots
            ),
        ];
    }
}
