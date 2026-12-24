import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type {User} from "../types/User.ts";
import {handleAuthError} from "./useAuth.ts";

type UserDto = {
    user: User
}

async function fetchMe(): Promise<UserDto> {
    return api("/me");
}

export function useUser() {
    return useQuery({
        queryKey: ["me"],
        queryFn: fetchMe,
        meta: {handleError: handleAuthError},
        enabled: !!localStorage.getItem('token'),
        staleTime: 60 * 60 * 1000, // cache for 60 min
        refetchOnWindowFocus: false,
        retry: false, // don’t retry if 401
    });
}
