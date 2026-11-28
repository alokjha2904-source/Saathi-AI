import { useEffect, useRef } from 'react'
import toast from 'react-hot-toast'
import { getApiErrorMessage } from '../utils/constants'

/**
 * Show a single toast error notification when a React Query v5 query enters an error state.
 */
export function useQueryErrorToast(isError, error, fallbackMessage = 'Failed to fetch data') {
  const lastErrorRef = useRef(null)

  useEffect(() => {
    if (isError && error && lastErrorRef.current !== error) {
      lastErrorRef.current = error
      toast.error(getApiErrorMessage(error, fallbackMessage))
    }
    if (!isError) {
      lastErrorRef.current = null
    }
  }, [isError, error, fallbackMessage])
}
