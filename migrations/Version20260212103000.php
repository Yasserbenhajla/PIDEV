<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260212103000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Align rendez_vous.statut values to EN_ATTENTE/ACCEPTE/ANNULE/EN_COURS and migrate legacy statuses';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("UPDATE rendez_vous SET statut = 'ANNULE' WHERE statut = 'REFUSE'");
        $this->addSql("UPDATE rendez_vous SET statut = 'ACCEPTE' WHERE statut = 'PLANIFIER'");
        $this->addSql("UPDATE rendez_vous SET statut = 'EN_ATTENTE' WHERE statut IS NULL OR statut NOT IN ('EN_ATTENTE', 'ACCEPTE', 'ANNULE', 'EN_COURS')");
        $this->addSql("ALTER TABLE rendez_vous CHANGE statut statut VARCHAR(20) NOT NULL DEFAULT 'EN_ATTENTE'");
    }

    public function down(Schema $schema): void
    {
        $this->addSql("UPDATE rendez_vous SET statut = 'REFUSE' WHERE statut = 'ANNULE'");
        $this->addSql("UPDATE rendez_vous SET statut = 'ACCEPTE' WHERE statut = 'EN_COURS'");
        $this->addSql("ALTER TABLE rendez_vous CHANGE statut statut VARCHAR(20) NOT NULL DEFAULT 'EN_ATTENTE'");
    }
}
