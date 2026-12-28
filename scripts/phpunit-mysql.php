<?php

/*
 * Prints phpunit.xml pointed at a MySQL database, for the "test-mysql" job:
 *
 *   php scripts/phpunit-mysql.php > phpunit.mysql.xml
 *   DB_HOST=127.0.0.1 DB_USERNAME=… DB_PASSWORD=… ./vendor/bin/phpunit -c phpunit.mysql.xml
 *
 * phpunit.xml itself forces an in-memory SQLite, so that no local setting can
 * point the suite, which empties its database, at one that matters. This one
 * always uses the database `tfe_test` for the same reason.
 */
$xml = file_get_contents(__DIR__.'/../phpunit.xml');
$out = str_replace(
    ['name="DB_CONNECTION" value="sqlite"', 'name="DB_DATABASE" value=":memory:"'],
    ['name="DB_CONNECTION" value="mysql"', 'name="DB_DATABASE" value="tfe_test"'],
    $xml,
    $count,
);
if ($count !== 2) {
    fwrite(STDERR, "phpunit.xml no longer sets the database the way this script expects.\n");
    exit(1);
}
echo $out;
