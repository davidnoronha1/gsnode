all: build

setup:
	# No setup needed with Zig

build-js:
# 	bun build js/pb_example.ts --bundle --outdir=js_dist --target=browser

build-native:
	cd native && zig build

run:
	$(MAKE) -C .. build
	../zig-out/bin/aerogel \
		--config ./aerogel.cfg.json

run-published:
	$(MAKE) -C .. build
	../zig-out/bin/aerogel \
		--config ./aerogel.cfg.json

run-native: build-native
	cd native && zig build dbg
	./native/native-dbg

build: build-js build-native
