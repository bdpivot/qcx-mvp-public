/**
 * Hook for secure form handling with validation and audit logging
 */

import { useState, useCallback } from 'react';
import { validateRequestPayload, sanitizeInput, detectSQLInjection } from '@/lib/security';
import { auditLogger, logFormSubmission } from '@/lib/auditLogger';
import { apiRateLimit } from '@/lib/rateLimit';

interface SecureFormConfig {
  formName: string;
  requiredFields?: string[];
  maxSubmissions?: number;
  sanitizeFields?: string[];
}

interface ValidationError {
  field: string;
  message: string;
}

export function useSecureForm(config: SecureFormConfig) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [submissionCount, setSubmissionCount] = useState(0);

  const validateForm = useCallback((data: Record<string, any>): boolean => {
    const newErrors: ValidationError[] = [];

    // Check rate limiting
    const rateLimit = apiRateLimit.checkLimit(`form_${config.formName}`);
    if (!rateLimit.allowed) {
      newErrors.push({
        field: '_global',
        message: 'Too many form submissions. Please wait before trying again.'
      });
      
      auditLogger.logSecurityEvent('rate_limit_exceeded', {
        form_name: config.formName,
        reset_time: rateLimit.resetTime
      });
    }

    // Check submission count
    if (config.maxSubmissions && submissionCount >= config.maxSubmissions) {
      newErrors.push({
        field: '_global',
        message: 'Maximum number of submissions reached for this session.'
      });
    }

    // Validate payload structure
    const validation = validateRequestPayload(data, config.requiredFields);
    if (!validation.isValid) {
      validation.errors.forEach(error => {
        newErrors.push({
          field: '_global',
          message: error
        });
      });
    }

    // Check for SQL injection attempts in all string fields
    Object.entries(data).forEach(([field, value]) => {
      if (typeof value === 'string') {
        if (detectSQLInjection(value)) {
          newErrors.push({
            field,
            message: 'Invalid characters detected in field.'
          });
          
          auditLogger.logSecurityEvent('sql_injection_attempt', {
            form_name: config.formName,
            field,
            detected_pattern: value.substring(0, 50)
          });
        }
      }
    });

    setErrors(newErrors);
    return newErrors.length === 0;
  }, [config.formName, config.requiredFields, config.maxSubmissions, submissionCount]);

  const sanitizeFormData = useCallback((data: Record<string, any>): Record<string, any> => {
    const sanitized = { ...data };

    // Sanitize specified fields
    config.sanitizeFields?.forEach(field => {
      if (sanitized[field] && typeof sanitized[field] === 'string') {
        sanitized[field] = sanitizeInput(sanitized[field]);
      }
    });

    return sanitized;
  }, [config.sanitizeFields]);

  const submitForm = useCallback(async <T>(
    data: Record<string, any>,
    submitFn: (sanitizedData: Record<string, any>) => Promise<T>
  ): Promise<T | null> => {
    setIsSubmitting(true);
    setErrors([]);

    try {
      // Validate form data
      if (!validateForm(data)) {
        logFormSubmission(config.formName, false, { 
          errors: errors.map(e => e.message),
          validation_failed: true 
        });
        return null;
      }

      // Sanitize form data
      const sanitizedData = sanitizeFormData(data);

      // Submit form
      const result = await submitFn(sanitizedData);
      
      // Log successful submission
      logFormSubmission(config.formName, true, {
        submission_count: submissionCount + 1
      });

      setSubmissionCount(prev => prev + 1);
      
      return result;
      
    } catch (error: any) {
      // Log failed submission
      logFormSubmission(config.formName, false, {
        error_message: error.message,
        submission_count: submissionCount
      });

      setErrors([{
        field: '_global',
        message: error.message || 'An unexpected error occurred.'
      }]);

      return null;
    } finally {
      setIsSubmitting(false);
    }
  }, [validateForm, sanitizeFormData, config.formName, submissionCount, errors]);

  const clearErrors = useCallback(() => {
    setErrors([]);
  }, []);

  const getFieldError = useCallback((field: string): string | undefined => {
    const error = errors.find(e => e.field === field);
    return error?.message;
  }, [errors]);

  const getGlobalError = useCallback((): string | undefined => {
    const error = errors.find(e => e.field === '_global');
    return error?.message;
  }, [errors]);

  return {
    isSubmitting,
    errors,
    submissionCount,
    submitForm,
    clearErrors,
    getFieldError,
    getGlobalError,
    validateForm,
    sanitizeFormData
  };
}