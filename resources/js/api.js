const API_URL = import.meta.env.VITE_API_URL ?? '';

async function requestJson(path, method, body, playerToken, playerIndex) {
    const headers = { Accept: 'application/json' };

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    if (playerToken) {
        headers.Authorization = `Bearer ${playerToken}`;
        headers['X-Player-Index'] = String(playerIndex);
    }

    const response = await fetch(`${API_URL}/api${path}`, {
        method,
        headers,
        cache: 'no-store',
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(response.ok
            ? 'La API devolvió una respuesta inválida.'
            : `La solicitud falló (HTTP ${response.status}).`);
    }

    if (!response.ok) {
        const validationMessage = data.errors
            ? Object.values(data.errors).flat().join(' ')
            : null;
        throw new Error(validationMessage ?? data.message ?? 'No se pudo completar la acción.');
    }

    return data;
}

export function postJson(path, body = {}, playerToken = null, playerIndex = null) {
    return requestJson(path, 'POST', body, playerToken, playerIndex);
}

export function getJson(path, playerToken, playerIndex) {
    return requestJson(path, 'GET', undefined, playerToken, playerIndex);
}
