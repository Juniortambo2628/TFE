<?php

namespace App\Http\Middleware;

use App\Support\ReadOnlySessionHandler;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Session\SessionManager;
use Symfony\Component\HttpFoundation\Response;

/**
 * Background pings may read the session but never write it (Dec 2026).
 *
 * Laravel saves the WHOLE session at the end of every request, so of two
 * requests that overlap the last one to finish wins. The trip planner sends
 * an analytics ping and the booking hand-off at the same moment; when the
 * ping finished last it wrote back its older copy, the trip the hand-off had
 * just stashed was gone, and the visitor signed up to an empty dashboard.
 *
 * Runs FIRST in the web group, so the session starts on a handler that drops
 * writes, and so the session cookies can be taken off the response: a ping
 * answered after a sign-in would otherwise put the old session id back.
 */
class ReadOnlySession
{
    /** Fire-and-forget endpoints: they record something and change no state. */
    public const PATHS = ['analytics/track', 'client-errors', 'admin/collaboration/heartbeat'];

    public function __construct(private SessionManager $sessions) {}

    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->is(...self::PATHS)) {
            return $next($request);
        }

        $store = $this->sessions->driver();
        $handler = $store->getHandler();
        $store->setHandler(new ReadOnlySessionHandler($handler));

        try {
            $response = $next($request);
        } finally {
            $store->setHandler($handler);
        }

        foreach ([config('session.cookie'), 'XSRF-TOKEN'] as $name) {
            $response->headers->removeCookie($name, config('session.path'), config('session.domain'));
        }

        return $response;
    }
}
