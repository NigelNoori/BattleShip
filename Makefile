# Top-level Makefile: delegate to subdirectory Makefiles

SUBDIRS := gameServer randomAiServer centerAiServer sweepAiServer

.PHONY: all $(SUBDIRS) clean help servers

all: servers

servers: $(SUBDIRS)

$(SUBDIRS):
	$(MAKE) -C $@ server

clean:
	@for d in $(SUBDIRS); do \
		$(MAKE) -C $$d clean || exit $$?; \
	done

help:
	@echo "Available targets:"; \
	echo "  servers - build all servers"; \
	echo "  clean   - run 'make clean' in each subproject"; \
	echo "  all     - alias for servers"
