<?php

namespace App\AdminTeam;

use Illuminate\Database\Eloquent\Model;
use Okjt\Kit\Workspace\Workspace;

/**
 * The workspace the admins share, for the OKJT kit's team features (who is
 * online, version history, roles). There is one admin, so there is no table:
 * just the id its rows carry.
 */
class AdminWorkspace extends Model implements Workspace
{
    public const ID = 1;

    public static function current(): self
    {
        return (new self)->forceFill(['id' => self::ID]);
    }

    public static function findByKey(?string $key): ?self
    {
        return self::current();
    }

    public function isActive(): bool
    {
        return true;
    }

    public function isPublished(): bool
    {
        return true;
    }
}
