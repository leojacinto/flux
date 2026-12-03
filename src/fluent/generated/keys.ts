import '@servicenow/sdk/global'

declare global {
    namespace Now {
        namespace Internal {
            interface Keys extends KeysRegistry {
                explicit: {
                    bom_json: {
                        table: 'sys_module'
                        id: '21f0db19287d4c2787bf4c2d8b950069'
                    }
                    package_json: {
                        table: 'sys_module'
                        id: 'b6886a5ca5634793b05bea2e3f016f2b'
                    }
                    'skill-lux-aiux-build': {
                        table: 'sn_build_agent_instruction'
                        id: 'bcf08843b8604ccc84991d6d0b629905'
                    }
                    'skill-lux-app-method': {
                        table: 'sn_build_agent_instruction'
                        id: '81bdbf04222a4b1b920816e1e3cd119a'
                        deleted: true
                    }
                    'skill-lux-ref-app': {
                        table: 'sn_build_agent_instruction'
                        id: 'e1db54016c094d088f8625ad69039386'
                    }
                    'skill-lux-ref-design': {
                        table: 'sn_build_agent_instruction'
                        id: 'df59104e8a18469083ae46ec3530a3c8'
                    }
                    'skill-lux-ref-foundation': {
                        table: 'sn_build_agent_instruction'
                        id: 'fc16ee47ab5a40ae8d6bc8fb18618642'
                    }
                }
            }
        }
    }
}
