#include "gst/gst.h"
#include <stdio.h>
#include <string.h>

// The export table itself lives in exports.c; here we only want the
// prototypes, so every export macro is a no-op.
#define AEROGEL_BEGIN_EXPORT
#define AEROGEL_EXPORTA(a, b)
#define AEROGEL_EXPORT(a, b, c)
#define AEROGEL_EXPORT_ASYNC(a, b, c)
#define AEROGEL_EXPORTA_ASYNC(a, b)
#define AEROGEL_END_EXPORT
#include "exported.h"
#include <glib.h>

// Strings are {offset,length} into the arena buffer, so print them bounded.
#define AGS(base, s) (int)(s).len, (const char *)(base) + (s).off

void _pretty_print_pad(const uint8_t *base, const gs_pad_info *pad) {
    printf("Pad Name: %.*s\n", AGS(base, pad->name));
    printf("Presence: %.*s\n", AGS(base, pad->presence));
    printf("Direction: %.*s\n", AGS(base, pad->direction));
    const gs_capability *caps =
        (const gs_capability *)(const void *)(base + pad->caps.off);
    for (uint32_t i = 0; i < pad->caps.count; i++) {
        const gs_capability *cap = &caps[i];
        printf("  Cap %u: %.*s\n", i + 1, AGS(base, cap->name));
        printf("    Features: %.*s\n", AGS(base, cap->features));
        const gs_capability_field *fields =
            (const gs_capability_field *)(const void *)(base + cap->fields.off);
        for (uint32_t j = 0; j < cap->fields.count; j++) {
            const gs_capability_field *field = &fields[j];
            printf("    Field: %.*s = %.*s\n",
                   AGS(base, field->key), AGS(base, field->value));
        }
    }
}

void _pretty_print_element(const uint8_t *base, const gs_element_info *elem) {
    printf("Element Name: %.*s\n", AGS(base, elem->name));
    printf("Long Name: %.*s\n", AGS(base, elem->longname));
    printf("Class: %.*s\n", AGS(base, elem->class));
    printf("Icon Name: %.*s\n", AGS(base, elem->icon_name));
    printf("Description: %.*s\n", AGS(base, elem->description));
    printf("Documentation URI: %.*s\n", AGS(base, elem->documentation_uri));

    printf("Input Pads:\n");
    const gs_pad_info *input_pads =
        (const gs_pad_info *)(const void *)(base + elem->input_pads.off);
    for (uint32_t i = 0; i < elem->input_pads.count; i++)
        _pretty_print_pad(base, &input_pads[i]);

    printf("Output Pads:\n");
    const gs_pad_info *output_pads =
        (const gs_pad_info *)(const void *)(base + elem->output_pads.off);
    for (uint32_t i = 0; i < elem->output_pads.count; i++)
        _pretty_print_pad(base, &output_pads[i]);

    printf("Options (Properties):\n");
    const gs_option_info *options =
        (const gs_option_info *)(const void *)(base + elem->options.off);
    for (uint32_t i = 0; i < elem->options.count; i++) {
        const gs_option_info *opt = &options[i];
        printf("  - Name: %.*s, Nick: %.*s, Type: %.*s, Default: %.*s\n",
               AGS(base, opt->name), AGS(base, opt->nick),
               AGS(base, opt->type_name), AGS(base, opt->default_value));
    }
}

int main(int argc, char **argv) {
    gst_init(&argc, &argv);

    aerogel_arena a;
    if (!ag_arena_init(&a, 4096))
        return 1;
    uint32_t root = AG_RESERVE_ROOT(&a, gs_elements_info);
    gs_elements_info info;
    memset(&info, 0, sizeof info);
    get_gs_elements(&a, &info);
    if (a.failed) {
        free(a.buf);
        return 1;
    }
    memcpy(a.buf + root, &info, sizeof info);

    const gs_element_info *elements =
        (const gs_element_info *)(const void *)(a.buf + info.elements.off);
    for (uint32_t i = 0; i < info.elements.count; i++) {
        const gs_element_info *elem = &elements[i];
        if (elem->name.len == (uint32_t)strlen("videoconvert") &&
            memcmp(a.buf + elem->name.off, "videoconvert", elem->name.len) == 0) {
            _pretty_print_element(a.buf, elem);
        }
    }

    free(a.buf);
    return 0;
}
