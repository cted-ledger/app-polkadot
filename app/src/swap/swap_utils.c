/*******************************************************************************
 *   (c) 2016 Ledger
 *   (c) 2018 - 2023 Zondax AG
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
#include "bignum.h"
#include "crypto.h"
#include "lib_standard_app/swap_lib_calls.h"
#include "swap.h"
#include "zxformat.h"

#include "coin.h"

////////////////////////////////////////////////////////////////

swap_coin_config_t get_swap_coin_config(const uint8_t *address_parameters, uint8_t address_parameters_length) {
    swap_coin_config_t config = {.decimals = DOT_DECIMALS, .ticker = DOT_TICKER, .ss58_prefix = DOT_SS58_PREFIX};
    if (address_parameters != NULL && address_parameters_length >= 2 + 2 * sizeof(uint32_t)) {
        uint32_t coin_type = 0;
        if (readU32BE(address_parameters + 2 + sizeof(uint32_t), &coin_type) == zxerr_ok) {
            if (coin_type == HDPATH_1_BITTENSOR) {
                config.decimals = TAO_DECIMALS;
                config.ticker = TAO_TICKER;
                config.ss58_prefix = TAO_SS58_PREFIX;
            }
        }
    }
    return config;
}

zxerr_t bytesAmountToStringBalance(uint8_t *amount, uint8_t amount_len, uint8_t decimals, const char *ticker, char *out,
                                   uint8_t out_len) {
    if (amount == NULL || out == NULL) {
        return zxerr_no_data;
    }

    uint8_t tmpBuf[50] = {0};

    // Convert byte array (up to 128bits/16bytes) to decimal string
    bignumBigEndian_to_bcd(tmpBuf, sizeof(tmpBuf), amount, amount_len);
    bignumBigEndian_bcdprint(out, out_len, tmpBuf, sizeof(tmpBuf));

    // Format number.
    if (!intstr_to_fpstr_inplace(out, out_len, decimals)) {
        return zxerr_encoding_failed;
    }

    // Add ticker prefix.
    CHECK_ZXERR(z_str3join(out, out_len, ticker, ""))

    // Trim trailing zeros
    number_inplace_trimming(out, 1);

    return zxerr_ok;
}

zxerr_t readU32BE(const uint8_t *input, uint32_t *output) {
    if (input == NULL || output == NULL) {
        return zxerr_no_data;
    }

    *output = 0;
    for (uint8_t i = 0; i < 4; i++) {
        *output += (uint32_t)*(input + i) << (32 - (8 * (i + 1)));
    }
    return zxerr_ok;
}

zxerr_t readU64BE(const uint8_t *input, uint64_t *output) {
    if (input == NULL || output == NULL) {
        return zxerr_no_data;
    }

    *output = 0;
    for (uint8_t i = 0; i < 8; i++) {
        *output += (uint64_t)*(input + i) << (64 - (8 * (i + 1)));
    }
    return zxerr_ok;
}
