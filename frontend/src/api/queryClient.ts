import {MutationCache, QueryCache, QueryClient} from '@tanstack/react-query';
import {showRequestError} from '../services/requestErrors.ts';

export const queryClient = new QueryClient({
    queryCache: new QueryCache({
        onError: (error, query) => {
            const handleError = query.meta?.handleError;
            if (typeof handleError !== 'function' || !handleError(error)) showRequestError(error);
        },
    }),
    mutationCache: new MutationCache({
        onError: (error, _variables, _context, mutation) => {
            if (!mutation.options.meta?.handlesErrors) showRequestError(error);
        },
    }),
});
