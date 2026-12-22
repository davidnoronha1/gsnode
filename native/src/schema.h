// Message schema. Replaces app.proto: no protoc, no protobuf-c, and no
// generated code. aerogel.h includes this file to declare the C structs and
// again to build their descriptors, whose offsets come from the compiler. The
// host forwards those descriptors to the browser at handshake.
//
//   F(type, name)           scalar, str, bytes, or blob
//   M(MsgType, name)        nested message, inline
//   A(ElemType, name)       array of ElemType
//   AS(scalar, name)        array of scalars

AEROGEL_MESSAGE(gs_info,
    F(str, version))

// Protobuf's map<string,string> has no direct flat-arena equivalent, so the
// fields are carried as repeated key/value entries. The JS service converts
// them back into a Record<string,string> for the UI.
AEROGEL_MESSAGE(gs_capability_field,
    F(str, key)
    F(str, value))

AEROGEL_MESSAGE(gs_capability,
    F(str, name)
    F(str, features)
    A(gs_capability_field, fields))

AEROGEL_MESSAGE(gs_pad_info,
    F(str, name)
    F(str, presence)
    F(str, direction)
    A(gs_capability, caps))

AEROGEL_MESSAGE(gs_option_info,
    F(str, name)
    F(str, nick)
    F(str, blurb)
    F(str, type_name)
    F(str, default_value)
    AS(str, enum_values)
    F(i64, int_min)
    F(i64, int_max)
    F(f64, double_min)
    F(f64, double_max))

AEROGEL_MESSAGE(gs_element_info,
    F(str, longname)
    F(str, name)
    F(str, class)
    F(str, icon_name)
    F(str, description)
    F(str, documentation_uri)
    A(gs_pad_info, input_pads)
    A(gs_pad_info, output_pads)
    A(gs_option_info, options))

AEROGEL_MESSAGE(gs_elements_info,
    A(gs_element_info, elements))

AEROGEL_MESSAGE(gs_run_pipeline_request,
    F(str, pipeline))

AEROGEL_MESSAGE(gs_pipeline_output,
    F(str, output)
    F(i32, exit_code)
    F(str, error))
