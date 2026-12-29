#!/usr/bin/env bash
# ==============================================================================
# TFE — is the checked-out commit older than the one that is live?
#
#   bash deploy/is-outdated.sh <live release name>     e.g. 20261229044841-20c03c3
#
# Exit 0: yes, releasing it would take the live site back. Exit 1: no.
#
# Releases start when a commit's tests finish, and two merges a minute apart can
# finish in the other order (29 Dec 2026: the older one went out last and undid
# the newer one). Anything this cannot tell (nothing live yet, a commit it does
# not know) counts as not outdated, so a release is never held back by mistake.
# ==============================================================================
set -uo pipefail

live="${1:-}"
live="${live##*-}"
[[ "$live" =~ ^[0-9a-f]{7,40}$ ]] || exit 1
live="$(git rev-parse --verify --quiet "$live^{commit}")" || exit 1
[[ "$live" != "$(git rev-parse HEAD)" ]] || exit 1
git merge-base --is-ancestor HEAD "$live"
