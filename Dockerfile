FROM node:18

# Install Ghostscript
RUN apt-get update && apt-get install -y ghostscript

WORKDIR /usr/src/app

# Copy package files and install
COPY package*.json ./
RUN npm install

# Copy everything from your current directory to the container
COPY . .

# Expose the port
EXPOSE 8080

# Use 'index.js' as the entry point
CMD [ "node", "index.js" ]