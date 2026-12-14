import '@testing-library/jest-dom/jest-globals'
import { afterEach, beforeEach, jest } from '@jest/globals'
import { installMatchMedia } from './matchMedia'

beforeEach(() => {
  installMatchMedia()
})

afterEach(() => {
  jest.restoreAllMocks()
  localStorage.clear()
  document.documentElement.className = ''
  document.documentElement.style.colorScheme = ''
})
