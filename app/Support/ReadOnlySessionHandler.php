<?php

namespace App\Support;

use SessionHandlerInterface;

/** Reads through to the real session handler and drops every change. */
class ReadOnlySessionHandler implements SessionHandlerInterface
{
    public function __construct(private SessionHandlerInterface $handler) {}

    public function open(string $path, string $name): bool
    {
        return $this->handler->open($path, $name);
    }

    public function close(): bool
    {
        return $this->handler->close();
    }

    public function read(string $id): string|false
    {
        return $this->handler->read($id);
    }

    public function write(string $id, string $data): bool
    {
        return true;
    }

    public function destroy(string $id): bool
    {
        return true;
    }

    public function gc(int $max_lifetime): int|false
    {
        return 0;
    }
}
