// Package migrations berisi skema PostgreSQL dan data contoh,
// dijalankan backend saat aplikasi dinyalakan.
package migrations

import "embed"

//go:embed *.sql
var Berkas embed.FS
