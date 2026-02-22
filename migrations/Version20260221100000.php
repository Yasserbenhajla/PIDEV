<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260221100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add doctor calendar tables: recurring availability, availability exceptions, and manual time blocks';
    }

    public function up(Schema $schema): void
    {
        $recurring = $schema->createTable('doctor_recurring_availability');
        $recurring->addColumn('id', 'integer', ['autoincrement' => true]);
        $recurring->addColumn('doctor_id', 'integer');
        $recurring->addColumn('weekday', 'integer');
        $recurring->addColumn('start_time', 'time_immutable');
        $recurring->addColumn('end_time', 'time_immutable');
        $recurring->addColumn('slot_minutes', 'integer');
        $recurring->setPrimaryKey(['id']);
        $recurring->addIndex(['doctor_id', 'weekday'], 'idx_doctor_recurring_doctor_weekday');

        $exceptions = $schema->createTable('doctor_availability_exception');
        $exceptions->addColumn('id', 'integer', ['autoincrement' => true]);
        $exceptions->addColumn('doctor_id', 'integer');
        $exceptions->addColumn('date', 'date_immutable');
        $exceptions->addColumn('start_time', 'time_immutable', ['notnull' => false]);
        $exceptions->addColumn('end_time', 'time_immutable', ['notnull' => false]);
        $exceptions->addColumn('type', 'string', ['length' => 20]);
        $exceptions->setPrimaryKey(['id']);
        $exceptions->addIndex(['doctor_id', 'date'], 'idx_doctor_exception_doctor_date');

        $blocks = $schema->createTable('doctor_time_block');
        $blocks->addColumn('id', 'integer', ['autoincrement' => true]);
        $blocks->addColumn('doctor_id', 'integer');
        $blocks->addColumn('start_datetime', 'datetime_immutable');
        $blocks->addColumn('end_datetime', 'datetime_immutable');
        $blocks->addColumn('note', 'text', ['notnull' => false]);
        $blocks->setPrimaryKey(['id']);
        $blocks->addIndex(['doctor_id', 'start_datetime'], 'idx_doctor_block_doctor_start');
    }

    public function down(Schema $schema): void
    {
        $schema->dropTable('doctor_time_block');
        $schema->dropTable('doctor_availability_exception');
        $schema->dropTable('doctor_recurring_availability');
    }
}
