FROM node:20-alpine
LABEL org.opencontainers.image.source="https://github.com/blureshot/us-npi-luhn-taxonomy-calc" \
      org.opencontainers.image.description="Offline US NPI validator: Luhn check digit with the 80840 prefix, batch CSV check, Type 1 / Type 2 reference. CLI." \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY package.json LICENSE ./
COPY src ./src
COPY bin ./bin
USER node
ENTRYPOINT ["node", "/app/bin/npi-calc.js"]
CMD ["--help"]
