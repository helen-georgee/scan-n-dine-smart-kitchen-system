# Use the latest LTS version of Node.js on a lightweight Alpine Linux base
FROM node:22-alpine

# Create app directory inside the container
WORKDIR /usr/src/app

# Copy package.json and package-lock.json first to cache layers
# This makes subsequent builds much faster
COPY package*.json ./

# Install only production dependencies for a smaller image
# Use 'npm install' if you don't have a package-lock.json
RUN npm install --omit=dev

# Copy the rest of the application code
COPY . .

# Expose the port your server runs on (from .env)
EXPOSE 3000

# Command to run your app
CMD ["npm", "start"]
