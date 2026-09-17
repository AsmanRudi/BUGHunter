export interface ParsedEndpoint {
  method: string;
  url: string;
  description?: string;
}

export class OpenApiParser {
  /**
   * Parses an OpenAPI v2 or v3 JSON string and extracts all defined endpoints.
   * @param jsonString The raw JSON string of the OpenAPI specification.
   * @returns Array of ParsedEndpoint.
   */
  public static parse(jsonString: string): ParsedEndpoint[] {
    const endpoints: ParsedEndpoint[] = [];
    
    try {
      const spec = JSON.parse(jsonString);
      
      // Both OpenAPI v2 (Swagger) and v3 define endpoints inside the "paths" object
      if (spec.paths && typeof spec.paths === 'object') {
        for (const [path, methodsObj] of Object.entries(spec.paths)) {
          if (typeof methodsObj !== 'object' || methodsObj === null) continue;
          
          for (const [method, details] of Object.entries(methodsObj)) {
            // Filter out non-http methods or common extensions like $ref, parameters, etc.
            const validMethods = ['get', 'post', 'put', 'delete', 'patch', 'options', 'head', 'trace'];
            if (!validMethods.includes(method.toLowerCase())) continue;
            
            const detailObj = details as any;
            endpoints.push({
              method: method.toUpperCase(),
              url: path, // Will be something like /api/v1/users/{id}
              description: detailObj?.summary || detailObj?.description || ''
            });
          }
        }
      }
    } catch (e) {
      throw new Error('Gagal mem-parsing spesifikasi OpenAPI: Format JSON tidak valid atau struktur tidak dikenali.');
    }
    
    return endpoints;
  }
}
