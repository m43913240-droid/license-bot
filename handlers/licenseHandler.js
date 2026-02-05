const config = require('../config');
const { v4: uuidv4 } = require('uuid');

module.exports = {

    generateKey() {
        const prefix = config.license.prefix;
        const segments = [];
        
        for (let i = 0; i < 4; i++) {
            segments.push(uuidv4().substring(0, 4).toUpperCase());
        }

        return `${prefix}-${segments.join('-')}`;
    }
};