package core

import (
	"net/http"
	"strings"
)

// Origin yang boleh memanggil API dari browser: frontend GitHub Pages
// dan pengembangan lokal. Token dikirim lewat header Authorization,
// bukan cookie, jadi kredensial CORS tidak diperlukan.
var originDiizinkan = map[string]bool{
	"https://mulyana-pixel.github.io": true,
	"http://localhost:3000":           true,
	"http://127.0.0.1:3000":           true,
}

// CORS mengizinkan frontend static (GitHub Pages) memanggil backend
// langsung, termasuk preflight OPTIONS untuk header Authorization.
func CORS(berikut http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if originDiizinkan[origin] {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Add("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
			w.Header().Set("Access-Control-Max-Age", "86400")
		}
		if r.Method == http.MethodOptions {
			if originDiizinkan[origin] {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			http.Error(w, "origin tidak diizinkan", http.StatusForbidden)
			return
		}
		berikut.ServeHTTP(w, r)
	})
}

// OriginDiizinkan untuk pengujian dan dokumentasi.
func OriginDiizinkan(origin string) bool {
	return originDiizinkan[strings.TrimSpace(origin)]
}
