// aerogel_export.h reads exported.h and schema.h to emit the glue wrappers,
// function tables, and message descriptors the host marshals at load time.
// This must happen in exactly one translation unit; the GStreamer function
// bodies live in api.c.
#include "aerogel.h"
#include "aerogel_export.h"
