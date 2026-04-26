FROM node:20-alpine
WORKDIR /app

# Install dependencies only; source code is bind-mounted in development.
COPY package*.json ./
RUN npm install

EXPOSE 3050
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3050"]
