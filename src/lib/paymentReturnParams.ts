export function paymentStatutLabel(statut?: string | null) {
  switch (statut) {
    case 'REUSSI':
      return 'Réussi';
    case 'ECHOUE':
      return 'Échoué';
    case 'INITIE':
      return 'En attente';
    case 'REMBOURSE':
      return 'Remboursé';
    default:
      return statut || 'Inconnu';
  }
}

export function paymentMethodLabel(provider?: string | null, wallet?: string | null) {
  const value = `${provider || ''} ${wallet || ''}`.toLowerCase();
  if (value.includes('mtn') || value.includes('momo')) return 'MTN MoMo';
  if (value.includes('orange') || value.includes('om')) return 'Orange Money';
  if (provider || wallet) return [provider, wallet].filter(Boolean).join(' · ');
  return 'Passerelle NGSER';
}

export function formatPaymentDate(iso?: string | null) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
