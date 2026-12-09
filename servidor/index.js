// El Picadón · servidor de cobros (Cloud Function de Firebase)
// Recibe el comprobante de compra de Google Play, lo verifica con Google y activa Pesca Pro.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { google } = require("googleapis");
const crypto = require("crypto");

admin.initializeApp();
const db = admin.firestore();
const PACKAGE = "app.casther.picadon";
const SKUS = ["pro_mensual", "pro_anual"]; // ids de las suscripciones en Play Console
const OK = ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"];

exports.verificarCompra = onCall({ region: "europe-west1" }, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Inicia sesión primero.");
  const uid = req.auth.uid;
  const token = String((req.data && req.data.token) || "");
  const sku = String((req.data && req.data.sku) || "");
  if (!token || !SKUS.includes(sku)) throw new HttpsError("invalid-argument", "Comprobante no válido.");

  // Un comprobante solo puede pertenecer a una cuenta
  const ref = db.collection("compras").doc(crypto.createHash("sha256").update(token).digest("hex"));
  const prev = await ref.get();
  if (prev.exists && prev.data().uid !== uid) throw new HttpsError("permission-denied", "Este pago ya está usado por otra cuenta.");

  const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/androidpublisher"] });
  const api = google.androidpublisher({ version: "v3", auth });
  let data;
  try { data = (await api.purchases.subscriptionsv2.get({ packageName: PACKAGE, token })).data; }
  catch (e) { throw new HttpsError("failed-precondition", "Google no reconoce este pago."); }

  const li = (data.lineItems || [])[0] || {};
  const hasta = li.expiryTime ? new Date(li.expiryTime) : null;
  if (!OK.includes(data.subscriptionState) || !hasta || hasta.getTime() < Date.now())
    throw new HttpsError("failed-precondition", "La suscripción no está activa.");

  // Confirmar la compra a Google (si no, la devuelve a los 3 días)
  if (data.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
    try { await api.purchases.subscriptions.acknowledge({ packageName: PACKAGE, subscriptionId: li.productId || sku, token, requestBody: {} }); } catch (e) { console.error("ack", e.message); }
  }

  await ref.set({ uid, sku, hasta: admin.firestore.Timestamp.fromDate(hasta), c: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  await db.collection("pro").doc(uid).set({ hasta: admin.firestore.Timestamp.fromDate(hasta), fuente: "play", sku }, { merge: true });
  return { ok: true, hasta: hasta.getTime() };
});
