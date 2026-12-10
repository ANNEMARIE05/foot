import StadiumLoader from '@/components/ui/StadiumLoader';

export default function Loading() {
  return (
    <div className="min-h-screen app-canvas flex items-center justify-center">
      <StadiumLoader label="Retour de paiement" sublabel="Vérification auprès de la passerelle" />
    </div>
  );
}
