.PHONY: build build-native build-frontend run run-firefox run-dist run-native package

build: build-native build-frontend

# Needs the GStreamer development files (gstreamer-1.0, glib-2.0, gobject-2.0).
build-native:
	cd native && zig build

build-frontend:
	bun install --frozen-lockfile
	bun run build

# Aerogel starts the Vite dev server itself (autoRun in aerogel.cfg.json).
run: build-native
	$(MAKE) -C .. build
	../zig-out/bin/aerogel --config ./aerogel.cfg.json

run-firefox: build-native
	$(MAKE) -C .. build
	../zig-out/bin/aerogel --config ./aerogel.cfg.json --variant firefox

# Serves the built dist/ instead of the dev server.
run-dist: build
	$(MAKE) -C .. build
	../zig-out/bin/aerogel --config ./aerogel.cfg.json --variant dist

# A command-line harness for the native code, without a browser.
run-native:
	cd native && zig build dbg
	./native/native-dbg

# One self-extracting file: the aerogel host with the native library and dist/ appended.
package: build
	$(MAKE) -C .. build
	$(MAKE) -C .. build-prod
	../zig-out/bin/aerogel-tool package \
		--config ./aerogel.cfg.json \
		--buildPackage ./gsnode-package \
		--aerogelBinary ../zig-out/bin/aerogel-prod
