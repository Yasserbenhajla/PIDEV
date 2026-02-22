<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260213120000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Normalize rendez_vous statuses to EN_COURS/ACCEPTE/REFUSE and set default EN_COURS; allow nullable patient/medecin for no-auth flow';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("UPDATE rendez_vous SET statut = 'REFUSE' WHERE statut = 'ANNULE'");
        $this->addSql("UPDATE rendez_vous SET statut = 'EN_COURS' WHERE statut = 'EN_ATTENTE'");
        $this->addSql("UPDATE rendez_vous SET statut = 'EN_COURS' WHERE statut IS NULL OR statut NOT IN ('EN_COURS', 'ACCEPTE', 'REFUSE')");
        $this->addSql("ALTER TABLE rendez_vous CHANGE statut statut VARCHAR(20) NOT NULL DEFAULT 'EN_COURS'");

        $this->addSql('ALTER TABLE rendez_vous DROP FOREIGN KEY FK_77CAEAEB6B899279');
        $this->addSql('ALTER TABLE rendez_vous DROP FOREIGN KEY FK_77CAEAEB31B0BAA');
        $this->addSql('ALTER TABLE rendez_vous CHANGE patient_id patient_id INT DEFAULT NULL');
        $this->addSql('ALTER TABLE rendez_vous CHANGE medecin_id medecin_id INT DEFAULT NULL');
        $this->addSql('ALTER TABLE rendez_vous ADD CONSTRAINT FK_77CAEAEB6B899279 FOREIGN KEY (patient_id) REFERENCES app_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE rendez_vous ADD CONSTRAINT FK_77CAEAEB31B0BAA FOREIGN KEY (medecin_id) REFERENCES app_user (id) ON DELETE SET NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql("UPDATE rendez_vous SET statut = 'ANNULE' WHERE statut = 'REFUSE'");
        $this->addSql("UPDATE rendez_vous SET statut = 'EN_ATTENTE' WHERE statut = 'EN_COURS'");
        $this->addSql("ALTER TABLE rendez_vous CHANGE statut statut VARCHAR(20) NOT NULL DEFAULT 'EN_ATTENTE'");

        $this->addSql('ALTER TABLE rendez_vous DROP FOREIGN KEY FK_77CAEAEB6B899279');
        $this->addSql('ALTER TABLE rendez_vous DROP FOREIGN KEY FK_77CAEAEB31B0BAA');
        $this->addSql('ALTER TABLE rendez_vous CHANGE patient_id patient_id INT NOT NULL');
        $this->addSql('ALTER TABLE rendez_vous CHANGE medecin_id medecin_id INT NOT NULL');
        $this->addSql('ALTER TABLE rendez_vous ADD CONSTRAINT FK_77CAEAEB6B899279 FOREIGN KEY (patient_id) REFERENCES app_user (id)');
        $this->addSql('ALTER TABLE rendez_vous ADD CONSTRAINT FK_77CAEAEB31B0BAA FOREIGN KEY (medecin_id) REFERENCES app_user (id)');
    }
}
