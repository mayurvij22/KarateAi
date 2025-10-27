```gherkin
Feature: Account Processing API - Add Buffer Account

  Background:
    # Configure environment and common parameters
    * def env = 'qa'
    * def baseUrl = 'https://localhost:8444'
    * configure connectTimeout = 5000
    * configure readTimeout = 10000
    * configure retries = 0
    * configure headers = {
        'tenantId': '657Q0RGVTJTZKC50AW2P8STYQC',
        'certificateId': '657Q0RGVTJTZKC50AW2P8STYQC',
        'contractId': '60300003779',
        'requestorId': 'ZPZB7DDS20PNHALMZCBX14RVCM',
        'isSLAMPreferred': 'false',
        'Content-Type': 'application/json'
      }
    # Optional auth token placeholder (if needed)
    # * def authToken = call read('classpath:getAuthToken.feature')
    # * configure headers = { Authorization: 'Bearer ' + authToken.accessToken }

  @api @accountProcessing @positive
  Scenario: Successful buffer account creation
    * def uniqueId = java.util.UUID.randomUUID().toString()
    * def requestId = java.util.UUID.randomUUID().toString()
    * configure headers = { 'unique-ID': uniqueId, 'requestId': requestId}
    Given path '/accountProcessing/v1/addBufferAccount'
    And request
      """
      {
        "productId": "BVARHQ9N2DJS6BYG6VZSSGL4ZV",
        "upc": "07675015370",
        "amount": 100,
        "currency": "USD"
      }
      """
    When method POST
    Then status 200
    And match response ==
      """
      {
        "accountId": "#string",
        "accountNumber": "#string",
        "transactionStatus": "APPROVED",
        "upc": "07675015370",
        "message": "Buffer account has been successfully created"
      }
      """
    And match responseHeaders['Content-Type'] contains 'application/json'
    # Optional: DB validation
    # * def preQuery = "SELECT COUNT(*) FROM accounts WHERE upc = '07675015370'"
    # * def postQuery = "SELECT * FROM accounts WHERE account_number = '#(response.accountNumber)'"


  @api @accountProcessing @negative @missingProductId
  Scenario: Negative - Missing productId
    * def uniqueId = java.util.UUID.randomUUID().toString()
    * def requestId = java.util.UUID.randomUUID().toString()
    * configure headers = { 'unique-ID': uniqueId, 'requestId': requestId}
    Given path '/accountProcessing/v1/addBufferAccount'
    And request
      """
      {
        "upc": "07675015370",
        "amount": 100,
        "currency": "USD"
      }
      """
    When method POST
    Then status 400
    And match response.message contains 'productId'


  @api @accountProcessing @negative @invalidUpc
  Scenario: Negative - Invalid UPC
    * def uniqueId = java.util.UUID.randomUUID().toString()
    * def requestId = java.util.UUID.randomUUID().toString()
    * configure headers = { 'unique-ID': uniqueId, 'requestId': requestId}
    Given path '/accountProcessing/v1/addBufferAccount'
    And request
      """
      {
        "productId": "BVARHQ9N2DJS6BYG6VZSSGL4ZV",
        "upc": "invalid_upc",
        "amount": 100,
        "currency": "USD"
      }
      """
    When method POST
    Then status 400
    And match response.message contains 'upc'


  @api @accountProcessing @negative @zeroAmount
  Scenario: Negative - Zero Amount
    * def uniqueId = java.util.UUID.randomUUID().toString()
    * def requestId = java.util.UUID.randomUUID().toString()
    * configure headers = { 'unique-ID': uniqueId, 'requestId': requestId}
    Given path '/accountProcessing/v1/addBufferAccount'
    And request
      """
      {
        "productId": "BVARHQ9N2DJS6BYG6VZSSGL4ZV",
        "upc": "07675015370",
        "amount": 0,
        "currency": "USD"
      }
      """
    When method POST
    Then status 400
    And match response.message contains 'amount'


  @api @accountProcessing @edge @minimumAmount
  Scenario: Edge - Minimum Amount
    * def uniqueId = java.util.UUID.randomUUID().toString()
    * def requestId = java.util.UUID.randomUUID().toString()
    * configure headers = { 'unique-ID': uniqueId, 'requestId': requestId}
    Given path '/accountProcessing/v1/addBufferAccount'
    And request
      """
      {
        "productId": "BVARHQ9N2DJS6BYG6VZSSGL4ZV",
        "upc": "07675015370",
        "amount": 1,
        "currency": "USD"
      }
      """
    When method POST
    Then status 200

  @api @accountProcessing @edge @maximumAmount
  Scenario: Edge - Maximum Amount
    * def uniqueId = java.util.UUID.randomUUID().toString()
    * def requestId = java.util.UUID.randomUUID().toString()
    * configure headers = { 'unique-ID': uniqueId, 'requestId': requestId}
    Given path '/accountProcessing/v1/addBufferAccount'
    And request
      """
      {
        "productId": "BVARHQ9N2DJS6BYG6VZSSGL4ZV",
        "upc": "07675015370",
        "amount": 1000000,
        "currency": "USD"
      }
      """
    When method POST
    Then status 200

  @api @accountProcessing @idempotency
  Scenario: Idempotency Check
    * def idempotencyKey = java.util.UUID.randomUUID().toString()
    * def uniqueId = java.util.UUID.randomUUID().toString()
    * def requestId = java.util.UUID.randomUUID().toString()
    * configure headers = { 'unique-ID': uniqueId, 'requestId': requestId, 'Idempotency-Key': idempotencyKey }
    Given path '/accountProcessing/v1/addBufferAccount'
    And request
      """
      {
        "productId": "BVARHQ9N2DJS6BYG6VZSSGL4ZV",
        "upc": "07675015370",
        "amount": 100,
        "currency": "USD"
      }
      """
    When method POST
    Then status 200
    * def firstResponse = response
    # Send the same request again
    Given path '/accountProcessing/v1/addBufferAccount'
    And request
      """
      {
        "productId": "BVARHQ9N2DJS6BYG6VZSSGL4ZV",
        "upc": "07675015370",
        "amount": 100,
        "currency": "USD"
      }
      """
    When method POST
    Then status 200
    And match response == firstResponse


  @api @accountProcessing @schemaValidation
  Scenario: Schema Validation
    * def uniqueId = java.util.UUID.randomUUID().toString()
    * def requestId = java.util.UUID.randomUUID().toString()
    * configure headers = { 'unique-ID': uniqueId, 'requestId': requestId}
    Given path '/accountProcessing/v1/addBufferAccount'
    And request
      """
      {
        "productId": "BVARHQ9N2DJS6BYG6VZSSGL4ZV",
        "upc": "07675015370",
        "amount": 100,
        "currency": "USD"
      }
      """
    When method POST
    Then status 200
    And match response == {
        accountId: '#string',
        accountNumber: '#string',
        transactionStatus: '#string',
        upc: '#string',
        message: '#string'
    }
```