import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

describe('App', () => {
  it('shows the app name', () => {
    const html = renderToString(<App />)

    expect(html).toContain('Plumette')
  })
})
