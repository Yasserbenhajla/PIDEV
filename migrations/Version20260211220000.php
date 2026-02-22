<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260211220000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Normalize rendez_vous.statut values and set default EN_ATTENTE';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("UPDATE rendez_vous SET statut = 'EN_ATTENTE' WHERE statut IS NULL OR statut NOT IN ('EN_ATTENTE', 'ACCEPTE', 'REFUSE')");
        $this->addSql("ALTER TABLE rendez_vous CHANGE statut statut VARCHAR(20) NOT NULL DEFAULT 'EN_ATTENTE'");
    }

    public function down(Schema $schema): void
    {
        $this->addSql("ALTER TABLE rendez_vous CHANGE statut statut VARCHAR(20) NOT NULL");
    }
}
