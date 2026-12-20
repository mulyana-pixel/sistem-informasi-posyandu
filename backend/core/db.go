// Berkas ini menghubungkan backend ke PostgreSQL dan menjalankan
// migrasi serta data contoh saat aplikasi dinyalakan.
package core

import (
	"context"
	"fmt"
	"sort"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"posyandu/backend/migrations"
)

// HubungkanDB membuka pool koneksi, menunggu database siap, lalu
// menjalankan semua migrasi berurutan. Migrasi aman dijalankan berulang.
func HubungkanDB(ctx context.Context, databaseURL string) (*pgxpool.Pool, error) {
	pool, err := pgxpool.New(ctx, databaseURL)
	if err != nil {
		return nil, fmt.Errorf("membuat pool database: %w", err)
	}
	var terakhir error
	for i := 0; i < 15; i++ {
		if terakhir = pool.Ping(ctx); terakhir == nil {
			break
		}
		time.Sleep(2 * time.Second)
	}
	if terakhir != nil {
		pool.Close()
		return nil, fmt.Errorf("database tidak bisa dihubungi: %w", terakhir)
	}
	if err := migrasi(ctx, pool); err != nil {
		pool.Close()
		return nil, err
	}
	return pool, nil
}

func migrasi(ctx context.Context, pool *pgxpool.Pool) error {
	nama, err := migrations.Berkas.ReadDir(".")
	if err != nil {
		return err
	}
	var daftar []string
	for _, f := range nama {
		daftar = append(daftar, f.Name())
	}
	sort.Strings(daftar)
	for _, n := range daftar {
		isi, err := migrations.Berkas.ReadFile(n)
		if err != nil {
			return err
		}
		if _, err := pool.Exec(ctx, string(isi)); err != nil {
			return fmt.Errorf("migrasi %s: %w", n, err)
		}
	}
	return nil
}

// RingkasanDB menghitung data contoh yang terbaca, untuk GET /health.
func RingkasanDB(ctx context.Context, pool *pgxpool.Pool) (balita, kegiatan int, err error) {
	err = pool.QueryRow(ctx,
		`SELECT (SELECT count(*) FROM balita), (SELECT count(*) FROM kegiatan)`).
		Scan(&balita, &kegiatan)
	return balita, kegiatan, err
}
