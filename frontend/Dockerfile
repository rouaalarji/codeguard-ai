# ---------- Etape 1: construire l'interface (Node) ----------
FROM node:22-alpine AS build
WORKDIR /app

# "npm ci" installe exactement les versions du fichier package-lock.json
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Verifie les types puis produit le dossier "dist" (HTML, JS et CSS optimises)
RUN npm run build

# ---------- Etape 2: servir les fichiers avec nginx ----------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
