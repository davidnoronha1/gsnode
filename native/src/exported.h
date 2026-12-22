// Function exports. Each synchronous function takes the output arena first, so
// it can allocate strings and arrays into the message it is filling.
#include "aerogel.h"

void get_gs_info(aerogel_arena *a, gs_info *output);
void get_gs_elements(aerogel_arena *a, gs_elements_info *output);
void run_pipeline(const gs_run_pipeline_request *request, uint32_t token);
void stop_pipeline(aerogel_arena *a, gs_info *output);
void get_logs(aerogel_arena *a, gs_pipeline_output *output);

AEROGEL_BEGIN_EXPORT
AEROGEL_EXPORTA(get_gs_info, gs_info)
AEROGEL_EXPORTA(get_gs_elements, gs_elements_info)
AEROGEL_EXPORT_ASYNC(run_pipeline, gs_run_pipeline_request, gs_pipeline_output)
AEROGEL_EXPORTA(stop_pipeline, gs_info)
AEROGEL_EXPORTA(get_logs, gs_pipeline_output)
AEROGEL_END_EXPORT
