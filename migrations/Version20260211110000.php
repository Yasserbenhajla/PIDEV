<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260211110000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create user, type_rendez_vous and rendez_vous tables with constraints';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE app_user (id INT AUTO_INCREMENT NOT NULL, email VARCHAR(180) NOT NULL, roles JSON NOT NULL, password VARCHAR(255) NOT NULL, nom VARCHAR(50) NOT NULL, prenom VARCHAR(50) NOT NULL, telephone VARCHAR(20) DEFAULT NULL, created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\', UNIQUE INDEX UNIQ_88BDF3E9E7927C74 (email), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE type_rendez_vous (id INT AUTO_INCREMENT NOT NULL, nom_type VARCHAR(100) NOT NULL, description LONGTEXT DEFAULT NULL, UNIQUE INDEX UNIQ_2CB39C591F1CA4D7 (nom_type), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE rendez_vous (id INT AUTO_INCREMENT NOT NULL, type_rendez_vous_id INT NOT NULL, patient_id INT NOT NULL, medecin_id INT NOT NULL, titre VARCHAR(120) NOT NULL, description LONGTEXT DEFAULT NULL, date_rdv DATE NOT NULL COMMENT \'(DC2Type:date_immutable)\', heure_rdv TIME NOT NULL COMMENT \'(DC2Type:time_immutable)\', statut VARCHAR(20) NOT NULL, INDEX IDX_77CAEAEB4AFE88ED (type_rendez_vous_id), INDEX IDX_77CAEAEB6B899279 (patient_id), INDEX IDX_77CAEAEB31B0BAA (medecin_id), UNIQUE INDEX UNIQ_77CAEAEB31B0BAA6CC30726E5C07A80 (medecin_id, date_rdv, heure_rdv), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('ALTER TABLE rendez_vous ADD CONSTRAINT FK_77CAEAEB4AFE88ED FOREIGN KEY (type_rendez_vous_id) REFERENCES type_rendez_vous (id)');
        $this->addSql('ALTER TABLE rendez_vous ADD CONSTRAINT FK_77CAEAEB6B899279 FOREIGN KEY (patient_id) REFERENCES app_user (id)');
        $this->addSql('ALTER TABLE rendez_vous ADD CONSTRAINT FK_77CAEAEB31B0BAA FOREIGN KEY (medecin_id) REFERENCES app_user (id)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE rendez_vous DROP FOREIGN KEY FK_77CAEAEB4AFE88ED');
        $this->addSql('ALTER TABLE rendez_vous DROP FOREIGN KEY FK_77CAEAEB6B899279');
        $this->addSql('ALTER TABLE rendez_vous DROP FOREIGN KEY FK_77CAEAEB31B0BAA');
        $this->addSql('DROP TABLE rendez_vous');
        $this->addSql('DROP TABLE type_rendez_vous');
        $this->addSql('DROP TABLE app_user');
    }
}
