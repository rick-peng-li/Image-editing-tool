import { defineConfig } from 'vite'
import { resolve } from 'path'

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 3000
  },
  build: {
    // lib: {
    //   entry: resolve(__dirname, 'src/main.ts'),
    //   name: 'ImageEditor',
    //   fileName: 'image-editor'
    // },
    // rollupOptions: {
    //   // make sure to externalize deps that shouldn't be bundled
    //   // into your library
    //   external: [],
    //   output: {
    //     globals: {}
    //   }
    // }
  }
})
