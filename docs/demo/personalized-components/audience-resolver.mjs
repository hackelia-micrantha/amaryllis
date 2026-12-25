// Generated from example/src/personaDemo/audienceResolver.ts; do not edit.
function admitAudience(value) {
    switch (value) {
        case 'developer':
        case 'security_reviewer':
        case 'hiring_manager':
        case 'open_source_contributor':
        case 'founder_customer':
        case 'unknown':
            return value;
        default:
            return undefined;
    }
}
const reasons = {
    query: 'explicit-query',
    manual: 'explicit-manual',
    route: 'route-default',
};
export function resolveAudience({ queryValues, manual, routeDefault, }) {
    const candidates = [
        {
            source: 'query',
            audience: queryValues?.length === 1 ? admitAudience(queryValues[0]) : undefined,
        },
        { source: 'manual', audience: admitAudience(manual) },
        { source: 'route', audience: admitAudience(routeDefault) },
    ];
    const hints = [];
    for (const { audience, source } of candidates) {
        if (audience !== undefined) {
            hints.push({ audience, source });
        }
    }
    const winner = hints[0];
    const audience = winner?.audience ?? 'unknown';
    return {
        audience,
        confidence: audience === 'unknown' ? 0 : 1,
        hints,
        resolvedBy: winner ? [winner.source] : [],
        reason: winner ? reasons[winner.source] : 'neutral-default',
    };
}
