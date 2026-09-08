-- AlterEnum
ALTER TYPE "NovedadStatus" ADD VALUE 'AGENDADA';

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'MECANICO';

-- AlterTable
ALTER TABLE "Novedad" ADD COLUMN     "appointmentAt" TIMESTAMP(3),
ADD COLUMN     "appointmentNote" TEXT,
ADD COLUMN     "appointmentSetById" TEXT,
ADD COLUMN     "mechanicNotes" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "accessCode" TEXT;

-- AddForeignKey
ALTER TABLE "Novedad" ADD CONSTRAINT "Novedad_appointmentSetById_fkey" FOREIGN KEY ("appointmentSetById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
