import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

console.log('=== TEST SUITE: FRONTOFFICE API CONTRACTS & PAYLOADS ===');

const specPath = process.env.API_SPEC_PATH || resolve(process.cwd(), 'scratch/front-office.json');
if (!existsSync(specPath)) {
  console.log('[test] OpenAPI spec not found, skipping API contracts check.');
  process.exit(0);
}
const foSpec = JSON.parse(readFileSync(specPath, 'utf8'));

// Helper to assert endpoint exists in spec
function assertEndpointExists(method, path) {
  const op = foSpec.paths[path]?.[method.toLowerCase()];
  assert.ok(op, `Expected ${method.toUpperCase()} ${path} to exist in Front-office OpenAPI specification`);
  return op;
}

// 1. Auth & Users endpoints
console.log('Testing Auth & Client Registration endpoints...');
assertEndpointExists('POST', '/api/v1/auth/login');
assertEndpointExists('POST', '/api/v1/auth/refresh');
assertEndpointExists('POST', '/api/v1/auth/register');
assertEndpointExists('POST', '/api/v1/users/clients');
assertEndpointExists('POST', '/api/v1/auth/logout');
assertEndpointExists('GET', '/api/v1/auth/me');
assertEndpointExists('GET', '/api/v1/auth/verify');
assertEndpointExists('POST', '/api/v1/auth/otp');
assertEndpointExists('POST', '/api/v1/auth/otp/verify');
assertEndpointExists('POST', '/api/v1/auth/reset-password');

// Check CreateUser schema for clients
const clientRegisterSchema = foSpec.components.schemas.CreateUser;
assert.ok(clientRegisterSchema.required.includes('phone') && clientRegisterSchema.required.includes('indicatif'), 'CreateUser requires phone and indicatif');
assert.ok('acceptCgv' in clientRegisterSchema.properties, 'CreateUser should have acceptCgv');

// 2. Compte & Changement de téléphone
console.log('Testing Compte & Phone Change endpoints...');
assertEndpointExists('PUT', '/api/v1/compte/moi');
assertEndpointExists('POST', '/api/v1/compte/moi/telephone/otp');
assertEndpointExists('PUT', '/api/v1/compte/moi/telephone');

const updateProfilSchema = foSpec.components.schemas.MettreAJourProfilDto;
assert.ok('firstname' in updateProfilSchema.properties && 'lastname' in updateProfilSchema.properties, 'MettreAJourProfilDto should have firstname and lastname');

const changePhoneOtpSchema = foSpec.components.schemas.DemanderChangementTelephoneDto;
assert.ok(changePhoneOtpSchema.required.includes('nouveauTelephone') && changePhoneOtpSchema.required.includes('indicatif'), 'DemanderChangementTelephoneDto requires nouveauTelephone and indicatif');

const confirmPhoneSchema = foSpec.components.schemas.ChangerTelephoneDto;
assert.ok(confirmPhoneSchema.required.includes('code') && confirmPhoneSchema.required.includes('nouveauTelephone'), 'ChangerTelephoneDto requires code and nouveauTelephone');

// 3. Paniers endpoints
console.log('Testing Paniers endpoints...');
assertEndpointExists('POST', '/api/v1/paniers');
assertEndpointExists('GET', '/api/v1/paniers/{id}');
assertEndpointExists('POST', '/api/v1/paniers/{id}/lignes');
assertEndpointExists('DELETE', '/api/v1/paniers/{id}/lignes/{ligneId}');
assertEndpointExists('PUT', '/api/v1/paniers/{id}/lignes/{ligneId}');
assertEndpointExists('PUT', '/api/v1/paniers/{id}/lignes/{ligneId}/porteur');
assertEndpointExists('POST', '/api/v1/paniers/{id}/recalculer');
assertEndpointExists('POST', '/api/v1/paniers/merge');
assertEndpointExists('GET', '/api/v1/paniers/session/{sessionKey}');
assertEndpointExists('GET', '/api/v1/paniers/moi');

const lignePanierSchema = foSpec.components.schemas.LignePanierDto;
assert.ok('categorieId' in lignePanierSchema.properties && 'quantite' in lignePanierSchema.properties, 'LignePanierDto requires categorieId and quantite');
assert.ok('porteurType' in lignePanierSchema.properties, 'LignePanierDto should support porteurType');

// 4. Commandes & Checkout
console.log('Testing Commandes endpoints...');
assertEndpointExists('POST', '/api/v1/commandes');
assertEndpointExists('GET', '/api/v1/commandes/{id}');
assertEndpointExists('GET', '/api/v1/commandes/moi');

const checkoutSchema = foSpec.components.schemas.CheckoutDto;
assert.ok(checkoutSchema.required.includes('panierId'), 'CheckoutDto requires panierId');

// 5. Paiements
console.log('Testing Paiements endpoints...');
assertEndpointExists('POST', '/api/v1/paiements');
assertEndpointExists('GET', '/api/v1/paiements/{id}');
assertEndpointExists('POST', '/api/v1/paiements/{id}/rafraichir');

const initPaiementSchema = foSpec.components.schemas.InitPaiementDto;
assert.ok(initPaiementSchema.required.includes('commandeId'), 'InitPaiementDto requires commandeId');

// 6. Billets, QR, PDF & Transferts
console.log('Testing Billets & Transferts endpoints...');
assertEndpointExists('GET', '/api/v1/billets/moi');
assertEndpointExists('GET', '/api/v1/billets/{id}');
assertEndpointExists('GET', '/api/v1/billets/{id}/qr');
assertEndpointExists('GET', '/api/v1/billets/{id}/pdf');
assertEndpointExists('POST', '/api/v1/billets/{id}/renvoyer');
assertEndpointExists('POST', '/api/v1/billets/{id}/transferts');
assertEndpointExists('GET', '/api/v1/transferts/moi');
assertEndpointExists('POST', '/api/v1/transferts/{id}/annuler');
assertEndpointExists('GET', '/api/v1/transferts/invitation/{token}');
assertEndpointExists('POST', '/api/v1/transferts/invitation/{token}/inscrire');

const transferSchema = foSpec.components.schemas.DemanderTransfertDto;
assert.ok(transferSchema.required.includes('toPhone'), 'DemanderTransfertDto requires toPhone');

// 7. Bénéficiaires
console.log('Testing Bénéficiaires endpoints...');
assertEndpointExists('GET', '/api/v1/beneficiaires');
assertEndpointExists('POST', '/api/v1/beneficiaires');
assertEndpointExists('DELETE', '/api/v1/beneficiaires/{id}');

const beneficiaireSchema = foSpec.components.schemas.BeneficiaireDto;
assert.ok(beneficiaireSchema.required.includes('firstname') && beneficiaireSchema.required.includes('lastname'), 'BeneficiaireDto requires firstname and lastname');
assert.ok(beneficiaireSchema.required.includes('phone') && beneficiaireSchema.required.includes('indicatif'), 'BeneficiaireDto requires phone and indicatif');

// 8. Fenêtres de vente (Queue)
console.log('Testing Sales Queue endpoints...');
assertEndpointExists('POST', '/api/v1/fenetres-vente/{id}/file-attente/rejoindre');
assertEndpointExists('GET', '/api/v1/fenetres-vente/{id}/file-attente/statut');
assertEndpointExists('GET', '/api/v1/fenetres-vente/{id}/file-attente/position');

// 9. Catalogue & Hero analytics
console.log('Testing Catalogue & Analytics endpoints...');
assertEndpointExists('GET', '/api/v1/catalogue');
assertEndpointExists('GET', '/api/v1/catalogue/hero');
assertEndpointExists('GET', '/api/v1/catalogue/evenements/{id}');
assertEndpointExists('GET', '/api/v1/catalogue/evenements/{id}/tarifs');
assertEndpointExists('GET', '/api/v1/catalogue/matchs/{id}');
assertEndpointExists('GET', '/api/v1/catalogue/matchs/{id}/tarifs');
assertEndpointExists('POST', '/api/v1/catalogue/hero/{phareId}/impression');
assertEndpointExists('POST', '/api/v1/catalogue/hero/{phareId}/clic-hero');
assertEndpointExists('POST', '/api/v1/catalogue/hero/{phareId}/clic-cta');

// 10. Holds
console.log('Testing Holds endpoints...');
assertEndpointExists('GET', '/api/v1/holds/{id}');
assertEndpointExists('DELETE', '/api/v1/holds/{id}');
assertEndpointExists('POST', '/api/v1/holds/{id}/consommer');
assertEndpointExists('GET', '/api/v1/holds/equivalents');

console.log('✅ ALL FRONTOFFICE API CONTRACT TESTS PASSED (100% SUCCESS)');
