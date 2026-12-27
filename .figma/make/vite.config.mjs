export default {
  publicDir: false,
  server: {
    watch: { ignored: ['**/.figma-static-output/**', '**/.figma-static-output'] },
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.figma/**', '**/.figma-static-output/**'],
    },
  },
};
