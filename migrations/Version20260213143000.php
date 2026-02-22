<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260213143000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Ensure rendez_vous.patient_id and rendez_vous.medecin_id are nullable for medecin form flow';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("ALTER TABLE rendez_vous MODIFY patient_id INT DEFAULT NULL");
        $this->addSql("ALTER TABLE rendez_vous MODIFY medecin_id INT DEFAULT NULL");
    }

    public function down(Schema $schema): void
    {
        $this->addSql("ALTER TABLE rendez_vous MODIFY patient_id INT NOT NULL");
        $this->addSql("ALTER TABLE rendez_vous MODIFY medecin_id INT NOT NULL");
    }
}
