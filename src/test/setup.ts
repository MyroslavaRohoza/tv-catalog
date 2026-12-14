import '@testing-library/jest-dom/jest-globals'
import { afterEach, jest } from '@jest/globals'

afterEach(() => {
  jest.restoreAllMocks()
})
