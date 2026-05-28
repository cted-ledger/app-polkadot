/*******************************************************************************
 *   (c) 2018 - 2024 Zondax AG
 *
 *  Licensed under the Apache License, Version 2.0 (the "License");
 *  you may not use this file except in compliance with the License.
 *  You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 *  Unless required by applicable law or agreed to in writing, software
 *  distributed under the License is distributed on an "AS IS" BASIS,
 *  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 *  See the License for the specific language governing permissions and
 *  limitations under the License.
 ********************************************************************************/
#pragma once

#include "stdbool.h"
#include "stdint.h"
#include "zxerror.h"

#define DOT_DECIMALS    10
#define DOT_TICKER      "DOT "
#define DOT_SS58_PREFIX 0

#define TAO_DECIMALS    9
#define TAO_TICKER      "TAO "
#define TAO_SS58_PREFIX 42

typedef struct {
    uint8_t decimals;
    const char *ticker;
    uint8_t ss58_prefix;
} swap_coin_config_t;

// Resolve coin config from address parameters (derivation path).
// Returns TAO config if path contains HDPATH_1_BITTENSOR, DOT config otherwise.
swap_coin_config_t get_swap_coin_config(const uint8_t *address_parameters, uint8_t address_parameters_length);

// Helper functions for swap handlers
zxerr_t bytesAmountToStringBalance(uint8_t *amount, uint8_t amount_len, uint8_t decimals, const char *ticker, char *out,
                                   uint8_t out_len);
zxerr_t readU64BE(const uint8_t *input, uint64_t *output);
zxerr_t readU32BE(const uint8_t *input, uint32_t *output);
