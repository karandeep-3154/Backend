# Use Node.js as the base
FROM node:18

# Install Ghostscript
RUN apt-get update && apt-get install -y ghostscript

# Create app directory
WORKDIR /usr/src/app

# Install app dependencies
COPY package*.json ./
RUN npm install

# Bundle app source
COPY . .

# Use the PORT environment variable assigned by Render
EXPOSE 8080

CMD [ "node", "server.js" ]