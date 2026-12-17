#!/bin/sh
# Prueba E2E del despliegue: login (Sanctum) -> POST /api/orders -> PUT /api/orders/{id}/status.
# Uso: sh docker/scripts/e2e-smoke.sh [BASE_URL]   (por defecto http://localhost:8000)
set -eu

BASE="${1:-http://localhost:8000}"
EMAIL="${E2E_EMAIL:-admin@tiendanorte.test}"
PASS="${E2E_PASSWORD:-password}"
SLUG="${E2E_SLUG:-tienda-norte}"
H='Accept: application/json'
C='Content-Type: application/json'

# Primer valor numerico de una clave en el JSON (sin jq)
json_first() { grep -o "\"$1\":[0-9][0-9]*" | head -n1 | cut -d: -f2; }

echo "== 1. Salud"
curl -fsS "$BASE/api/health"; echo

echo "== 2. Login (token Sanctum + contexto tenant '$SLUG')"
LOGIN=$(curl -fsS -X POST "$BASE/api/login" -H "$H" -H "$C" \
    -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\",\"slug\":\"$SLUG\"}")
TOKEN=$(echo "$LOGIN" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
[ -n "$TOKEN" ] || { echo "login fallido: $LOGIN"; exit 1; }
echo "token obtenido (${#TOKEN} caracteres)"
A="Authorization: Bearer $TOKEN"

echo "== 3. Producto del tenant"
PID=$(curl -fsS "$BASE/api/products" -H "$H" -H "$A" | json_first id)
[ -n "$PID" ] || { echo "sin productos"; exit 1; }
echo "product_id=$PID"

echo "== 4. POST /api/orders"
ORDER=$(curl -fsS -X POST "$BASE/api/orders" -H "$H" -H "$C" -H "$A" \
    -d "{\"customer_name\":\"Cliente E2E\",\"items\":[{\"product_id\":$PID,\"quantity\":1}]}")
echo "$ORDER" | cut -c1-300
OID=$(echo "$ORDER" | json_first id)
[ -n "$OID" ] || { echo "no se pudo crear el pedido"; exit 1; }
echo "order_id=$OID"

echo "== 5. PUT /api/orders/$OID/status (pendiente -> pagado)"
UPD=$(curl -fsS -X PUT "$BASE/api/orders/$OID/status" -H "$H" -H "$C" -H "$A" \
    -d '{"status":"pagado"}')
echo "$UPD" | cut -c1-300
echo "$UPD" | grep -q '"status":"pagado"' || { echo "transicion fallida"; exit 1; }

echo "== 6. GET /api/orders/$OID"
SHOW=$(curl -fsS "$BASE/api/orders/$OID" -H "$H" -H "$A")
echo "$SHOW" | cut -c1-300
echo "$SHOW" | grep -q '"status":"pagado"' || { echo "estado no persistido"; exit 1; }
echo "E2E_OK order_id=$OID"
