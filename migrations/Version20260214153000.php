<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260214153000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Drop legacy unique index on rendez_vous(medecin_id, date_rdv, heure_rdv) to support status-aware conflict checks';
    }

    public function up(Schema $schema): void
    {
        $schemaManager = $this->connection->createSchemaManager();
        $indexes = $schemaManager->listTableIndexes('rendez_vous');

        foreach ($indexes as $index) {
            $columns = $index->getColumns();
            sort($columns);

            $target = ['date_rdv', 'heure_rdv', 'medecin_id'];
            sort($target);

            if ($index->isUnique() && $columns === $target) {
                $this->addSql(sprintf('DROP INDEX %s ON rendez_vous', $index->getName()));
                break;
            }
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql('CREATE UNIQUE INDEX uniq_rendez_vous_medecin_date_heure ON rendez_vous (medecin_id, date_rdv, heure_rdv)');
    }
}
