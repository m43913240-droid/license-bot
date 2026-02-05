const config = require('../config');

module.exports = {
    async obfuscate(code, level = 'medium') {
        let result = code;

        switch (level) {
            case 'light':
                result = this.encryptStringsLight(result);
                break;
            case 'medium':
                result = this.encryptStrings(result);
                result = this.renameVariables(result);
                break;
            case 'strong':
                result = this.encryptStrings(result);
                result = this.renameVariables(result);
                result = this.addDeadCode(result);
                result = this.addAntiTamper(result);
                break;
            case 'extreme':
                result = this.encryptStrings(result);
                result = this.encryptNumbers(result);
                result = this.renameVariables(result);
                result = this.addDeadCode(result);
                result = this.addAntiTamper(result);
                result = this.wrapInVM(result);
                break;
        }

        return result;
    },

    encryptStringsLight(code) {
        return code.replace(/"([^"\\]|\\.)*"/g, (match) => {
            const content = match.slice(1, -1);
            const encoded = Buffer.from(content).toString('base64');
            return `(function() local b64="${encoded}" local r="" for i=1,#b64 do r=r..string.char(tonumber(b64:sub(i,i),16) or 0) end return r end)()`;
        });
    },

    encryptStrings(code) {
        const strings = [];
        let counter = 0;

        const result = code.replace(/"([^"\\]|\\.)*"|'([^'\\]|\\.)*'/g, (match) => {
            const content = match.slice(1, -1);
            const encoded = Buffer.from(content).toString('base64');
            strings.push(encoded);
            return `_S[${counter++}]`;
        });

        const decoder = `
local _S={}
local _d=function(s)
    local b='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    s=s:gsub('[^'..b..'=]','')
    return (s:gsub('.',function(x)
        if x=='=' then return '' end
        local r,f='',(b:find(x)-1)
        for i=6,1,-1 do r=r..(f%2^i-f%2^(i-1)>0 and '1' or '0') end
        return r
    end):gsub('%d%d%d?%d?%d?%d?%d?%d?',function(x)
        if #x~=8 then return '' end
        local c=0
        for i=1,8 do c=c+(x:sub(i,i)=='1' and 2^(8-i) or 0) end
        return string.char(c)
    end))
end
${strings.map((s, i) => `_S[${i}]=_d("${s}")`).join('\n')}
`;
        return decoder + '\n' + result;
    },

    encryptNumbers(code) {
        return code.replace(/\b(\d+)\b/g, (match) => {
            const num = parseInt(match);
            if (num < 10) return match;
            const a = Math.floor(Math.random() * 1000);
            return `(${num + a}-${a})`;
        });
    },

    renameVariables(code) {
        let counter = 0;
        const vars = new Map();
        
        return code.replace(/\blocal\s+([a-zA-Z_][a-zA-Z0-9_]*)/g, (match, name) => {
            if (!vars.has(name)) {
                vars.set(name, `_${(counter++).toString(16)}`);
            }
            return `local ${vars.get(name)}`;
        });
    },

    addDeadCode(code) {
        const dead = `
if false then
    local _x=function()end
    local _y={}
    for _=1,0 do end
end
`;
        return dead + code;
    },

    addAntiTamper(code) {
        return `
do
    local _c=function()
        if debug and debug.getinfo then
            return true
        end
    end
    pcall(_c)
end
${code}`;
    },

    wrapInVM(code) {
        return `
local _ENV=setmetatable({},{
    __index=function(_,k) return _G[k] end,
    __newindex=function(_,k,v) _G[k]=v end
})
${code}`;
    }
};