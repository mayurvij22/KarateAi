```gherkin
Feature: Card Inventory Processing API - Request Card

  Background:
    * url 'https://api.internal.integration.blackhawknetwork.com/cardInventoryProcessing/v1'
    * configure connectTimeout = 5000
    * configure readTimeout = 10000
    * configure retries = 0
    * def tenantId = 'HPCDKMSV763K2VGHCKQQ09QSGM'
    * def certificateId = '60300004232'
    * def merchantId = '836BND7HJQ1RCB21Z2NAF2CGSR'
    * def correlationId = 'aJEWyjF0Qsjpx-OJEaNlfQAAAK9'
    * def requestId = 'AS10I79SJGA99B5XAwdTEST'
    * def uniqueId = 'R591XWHFBKB190X606Z55R24H4'
    * header tenantId = tenantId
    * header certificateId = certificateId
    * header merchantId = merchantId
    * header correlationId = correlationId
    * header requestId = requestId
    * header previousAttempts = '0'
    * header Unique-ID = uniqueId
    * header Content-Type = 'application/json'

  @api @positive
  Scenario: Successful card request
    * def requestBody =
      """
      {
        "productId": "JDDNTX7CV8QKAQ66LCBNRS22TK",
        "numberOfCards": 1,
        "cardIssueType": "NEW",
        "currencyCode": "USD",
        "activationAmount": 100,
        "bufferedRequest": true,
        "isSaveToCardRepository": true,
        "orderInfo": {
          "orderId": "5XCX0GRFBH38DL533Y1XAPN5YC",
          "orderLineItemId": "AMHK42XSGDNGPYTC6FY5VC1ACC",
          "orderDate": "2024-08-20T17:14:57.000Z",
          "activationAmount": 100,
          "activationMerchantId": "60300004232",
          "externalOrderId": "0804323PM"
        }
      }
      """
    Given path '/cardInventoryProcessing/v1/requestCard'
    And request requestBody
    When method POST
    Then status 200
    And match response contains { cardDetails: { cardNumber: '#present' } }
    And match response.cardDetails.cardNumber != null

  @api @negative @invalidProductId
  Scenario: Request with invalid productId
    * def requestBody =
      """
      {
        "productId": "INVALID_PRODUCT_ID",
        "numberOfCards": 1,
        "cardIssueType": "NEW",
        "currencyCode": "USD",
        "activationAmount": 100,
        "bufferedRequest": true,
        "isSaveToCardRepository": true,
        "orderInfo": {
          "orderId": "5XCX0GRFBH38DL533Y1XAPN5YC",
          "orderLineItemId": "AMHK42XSGDNGPYTC6FY5VC1ACC",
          "orderDate": "2024-08-20T17:14:57.000Z",
          "activationAmount": 100,
          "activationMerchantId": "60300004232",
          "externalOrderId": "0804323PM"
        }
      }
      """
    Given path '/cardInventoryProcessing/v1/requestCard'
    And request requestBody
    When method POST
    Then status 400
    And match response.errors contains [{code: '#present', message: '#present'}]

  @api @negative @invalidCurrencyCode
  Scenario: Request with invalid currency code
    * def requestBody =
      """
      {
        "productId": "JDDNTX7CV8QKAQ66LCBNRS22TK",
        "numberOfCards": 1,
        "cardIssueType": "NEW",
        "currencyCode": "ZZZ",
        "activationAmount": 100,
        "bufferedRequest": true,
        "isSaveToCardRepository": true,
        "orderInfo": {
          "orderId": "5XCX0GRFBH38DL533Y1XAPN5YC",
          "orderLineItemId": "AMHK42XSGDNGPYTC6FY5VC1ACC",
          "orderDate": "2024-08-20T17:14:57.000Z",
          "activationAmount": 100,
          "activationMerchantId": "60300004232",
          "externalOrderId": "0804323PM"
        }
      }
      """
    Given path '/cardInventoryProcessing/v1/requestCard'
    And request requestBody
    When method POST
    Then status 400
    And match response.errors contains [{code: '#present', message: '#present'}]

  @api @edge @highCardCount
  Scenario: Requesting a large number of cards
    * def requestBody =
      """
      {
        "productId": "JDDNTX7CV8QKAQ66LCBNRS22TK",
        "numberOfCards": 1000,
        "cardIssueType": "NEW",
        "currencyCode": "USD",
        "activationAmount": 100,
        "bufferedRequest": true,
        "isSaveToCardRepository": true,
        "orderInfo": {
          "orderId": "5XCX0GRFBH38DL533Y1XAPN5YC",
          "orderLineItemId": "AMHK42XSGDNGPYTC6FY5VC1ACC",
          "orderDate": "2024-08-20T17:14:57.000Z",
          "activationAmount": 100,
          "activationMerchantId": "60300004232",
          "externalOrderId": "0804323PM"
        }
      }
      """
    Given path '/cardInventoryProcessing/v1/requestCard'
    And request requestBody
    When method POST
    Then status 200

  @api @idempotency
  Scenario: Idempotency check
    * def idempotencyKey = java.util.UUID.randomUUID().toString()
    * header Idempotency-Key = idempotencyKey
    * def requestBody =
      """
      {
        "productId": "JDDNTX7CV8QKAQ66LCBNRS22TK",
        "numberOfCards": 1,
        "cardIssueType": "NEW",
        "currencyCode": "USD",
        "activationAmount": 100,
        "bufferedRequest": true,
        "isSaveToCardRepository": true,
        "orderInfo": {
          "orderId": "5XCX0GRFBH38DL533Y1XAPN5YC",
          "orderLineItemId": "AMHK42XSGDNGPYTC6FY5VC1ACC",
          "orderDate": "2024-08-20T17:14:57.000Z",
          "activationAmount": 100,
          "activationMerchantId": "60300004232",
          "externalOrderId": "0804323PM"
        }
      }
      """
    Given path '/cardInventoryProcessing/v1/requestCard'
    And request requestBody
    When method POST
    Then status 200
    * def firstResponse = response
    * def firstCorrelationId = responseHeaders['correlationid'][0]

    Given path '/cardInventoryProcessing/v1/requestCard'
    And request requestBody
    And header Idempotency-Key = idempotencyKey
    When method POST
    Then status 200
    And match response == firstResponse
    And match responseHeaders['correlationid'][0] == firstCorrelationId

  @api @db @placeholder
  Scenario: DB validation placeholder
    * def preQuery = "SELECT COUNT(*) FROM card_inventory WHERE order_id = '5XCX0GRFBH38DL533Y1XAPN5YC';"
    * print 'Executing preQuery: ' + preQuery
    # TODO: Execute preQuery and store initial count

    * def requestBody =
      """
      {
        "productId": "JDDNTX7CV8QKAQ66LCBNRS22TK",
        "numberOfCards": 1,
        "cardIssueType": "NEW",
        "currencyCode": "USD",
        "activationAmount": 100,
        "bufferedRequest": true,
        "isSaveToCardRepository": true,
        "orderInfo": {
          "orderId": "5XCX0GRFBH38DL533Y1XAPN5YC",
          "orderLineItemId": "AMHK42XSGDNGPYTC6FY5VC1ACC",
          "orderDate": "2024-08-20T17:14:57.000Z",
          "activationAmount": 100,
          "activationMerchantId": "60300004232",
          "externalOrderId": "0804323PM"
        }
      }
      """
    Given path '/cardInventoryProcessing/v1/requestCard'
    And request requestBody
    When method POST
    Then status 200

    * def postQuery = "SELECT COUNT(*) FROM card_inventory WHERE order_id = '5XCX0GRFBH38DL533Y1XAPN5YC';"
    * print 'Executing postQuery: ' + postQuery
    # TODO: Execute postQuery and store final count
    # TODO: Assert that the final count is greater than the initial count.
```